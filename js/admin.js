
/* ============================================================
   DG PRODUCTS - ADMIN DASHBOARD
   Firebase Authentication + Product & Review Management
   Requires: firebase-config.js, data.js, common.js
   ============================================================ */

// Firebase Admin Authentication
const ADMIN_UIDS = new Set([
  "8XdPmN4TFteXsDrP1Zm4DihfSp72", // Developer Admin
  "xpDJ6ie5rYQqJjOPm1cMlrhLOXp2", // Client Admin
]);

// Firestore product functions
let firestoreProducts = null;
let stopAdminProductsListener = null;
let adminProductsLoaded = false;
const adminPendingToggles = new Set();

// Update one availability switch (checkbox + label text) in place.
function syncAvailabilitySwitch(input, available) {
  if (input.checked !== available) input.checked = available;

  const label = input
    .closest(".admin-switch")
    ?.querySelector(".admin-switch-text");

  if (label) {
    label.textContent = available
      ? AT("available", "Available")
      : AT("notAvailable", "Unavailable");
  }
}

async function startAdminProductsListener() {
  if (!adminAuthorizedNow()) return;

  if (!firestoreProducts) {
    firestoreProducts = await import("./firestore-products.js");
  }

  if (stopAdminProductsListener) {
    stopAdminProductsListener();
  }

  adminProductsLoaded = false;

  stopAdminProductsListener = firestoreProducts.listenToProducts(
    products => {
      if (!adminAuthorizedNow()) return;

      const previousProducts = productsInventory;
      const wasLoaded = adminProductsLoaded;

      // Same defaults as the public pages, so admin and website always agree.
      productsInventory = products.map(item => normalizeProduct({ ...item }));
      adminProductsLoaded = true;

      // A checkbox-only change should not replace the entire table.
      const onlyAvailabilityChanged =
        wasLoaded &&
        previousProducts.length === products.length &&
        products.every(product => {
          const old = previousProducts.find(
            item => item.id === product.id
          );

          if (!old) return false;

          const {
            available: oldAvailable,
            ...oldRest
          } = old;

          const {
            available: newAvailable,
            ...newRest
          } = product;

          return JSON.stringify(oldRest) ===
                 JSON.stringify(newRest);
        });

      if (onlyAvailabilityChanged) {
        // Touch only the rows whose availability really changed,
        // and never overwrite a switch that has a save in flight.
        const oldById = new Map(
          previousProducts.map(item => [item.id, item])
        );

        products.forEach(product => {
          if (adminPendingToggles.has(product.id)) return;

          const old = oldById.get(product.id);
          if (
            old &&
            isProductAvailable(old) === isProductAvailable(product)
          ) return;

          const input = document.querySelector(
            `#admin-products-table-body [data-toggle-id="${CSS.escape(product.id)}"]`
          );
          if (input) syncAvailabilitySwitch(input, isProductAvailable(product));
        });

        updateAdminStatValues();
      } else {
        renderAdminProductsList();
      }

      console.log(
        `Firestore: ${products.length} products loaded.`
      );
    },
    error => {
      console.error(
        "Firestore product loading failed:",
        error
      );
      showToast(AT("loadProductsFailed"));
    }
  );
}

// Firebase Authentication
let firebaseAuth = null;
let firebaseSignIn = null;
let firebaseSignOut = null;
let adminAuthorized = false;
let adminAuthReady = false;
let adminLoginBusy = false;
let adminReviewsFilter = "all";
let adminEditingName = "";

const $ = id => document.getElementById(id);

function adminEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function adminAuthorizedNow() {
  return Boolean(
    adminAuthReady &&
    adminAuthorized &&
    firebaseAuth?.currentUser &&
    ADMIN_UIDS.has(firebaseAuth.currentUser.uid)
  );
}

function showAdminLoginError(key = "") {
  const box = $("admin-login-error");
  if (!box) return;

  setLocalizedMessage(box, key);
  box.style.display = key ? "block" : "none";
}

function setAdminLoginBusy(busy) {
  adminLoginBusy = busy;

  const button = $("admin-login-submit-btn");
  if (!button) return;

  button.disabled = busy;
  button.setAttribute("aria-busy", String(busy));
}

function showAdminLoginPrompt() {
  const modal = $("admin-login-modal-backdrop");
  if (!modal) return;

  modal.classList.add("open");

  if ($("admin-password-input")) {
    $("admin-password-input").value = "";
  }

  setTimeout(() => $("admin-email-input")?.focus(), 100);
}

function closeAdminLoginPrompt() {
  $("admin-login-modal-backdrop")?.classList.remove("open");
}

async function initializeAdminFirebase() {
  try {
    const [
      { auth },
      {
        onAuthStateChanged,
        signInWithEmailAndPassword,
        signOut
      }
    ] = await Promise.all([
      import("./firebase-config.js"),
      import(
        "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js"
      )
    ]);

    firebaseAuth = auth;
    firebaseSignIn = signInWithEmailAndPassword;
    firebaseSignOut = signOut;

    onAuthStateChanged(firebaseAuth, async user => {
      adminAuthReady = true;

      const allowed = Boolean(
        user && ADMIN_UIDS.has(user.uid)
      );

      adminAuthorized = allowed;
      resetAdminAboutSession();

      if (allowed) {
        showAdminLoginError("");
        closeAdminLoginPrompt();
        openAdminDashboard();
        return;
      }

      closeAdminDashboard();
      showAdminLoginPrompt();

      if (user) {
        showAdminLoginError(
          "a_denied"
        );

        try {
          await firebaseSignOut(firebaseAuth);
        } catch (error) {
          console.error(
            "Unauthorized sign-out failed:",
            error
          );
        }
      }
    }, error => {
      console.error("Firebase auth state error:", error);
      resetAdminAboutSession();

      adminAuthReady = false;
      adminAuthorized = false;

      closeAdminDashboard();
      showAdminLoginPrompt();

      showAdminLoginError(
        "a_sessionFailed"
      );
    });
  } catch (error) {
    console.error("Firebase initialization error:", error);

    adminAuthReady = false;
    adminAuthorized = false;

    showAdminLoginPrompt();

    showAdminLoginError(
      "a_connectionFailed"
    );
  }
}

async function loginAdminWithFirebase() {
  if (adminLoginBusy) return;

  const emailInput = $("admin-email-input");
  const passwordInput = $("admin-password-input");

  const email = emailInput?.value.trim() || "";
  const password = passwordInput?.value || "";

  showAdminLoginError("");

  if (!email || !password) {
    showAdminLoginError(
      "a_enterCredentials"
    );
    return;
  }

  if (!firebaseAuth || !firebaseSignIn || !adminAuthReady) {
    showAdminLoginError(
      "a_authWait"
    );
    return;
  }

  setAdminLoginBusy(true);

  try {
    const credential = await firebaseSignIn(
      firebaseAuth,
      email,
      password
    );

    if (!ADMIN_UIDS.has(credential.user.uid)) {
      adminAuthorized = false;

      await firebaseSignOut(firebaseAuth);

      showAdminLoginError(
        "a_denied"
      );
      return;
    }

    adminAuthorized = true;
    passwordInput.value = "";
    closeAdminLoginPrompt();

    // onAuthStateChanged handles dashboard initialization.
    showToast(AT("loginSuccess"));
  } catch (error) {
    console.error("Admin login failed:", error.code);

    showAdminLoginError(
      "a_loginFailed"
    );
  } finally {
    setAdminLoginBusy(false);
  }
}

async function logoutAdminFromFirebase() {
  if (!firebaseAuth || !firebaseSignOut) return;

  try {
    await firebaseSignOut(firebaseAuth);

    adminAuthorized = false;
    closeAdminDashboard();

    DG.go("index.html");
  } catch (error) {
    console.error("Admin logout error:", error);
    showToast(AT("logoutFailed"));
  }
}

// Language Helpers
const AT = (key, fallback = "") =>
  getTranslation("a_" + key, fallback);

function atf(key, variables = {}) {
  return AT(key).replace(
    /\{(\w+)\}/g,
    (match, name) =>
      variables[name] !== undefined
        ? variables[name]
        : match
  );
}

function adminMoney(value) {
  const prefix =
    currentLanguage === "si"
      ? "රු."
      : currentLanguage === "ta"
        ? "ரூ."
        : "Rs.";

  return `${prefix} ${Number(value).toLocaleString()}`;
}

function refreshFormTitle() {
  const title = $("admin-form-title");
  if (!title) return;

  title.textContent = adminEditingName
    ? atf("formEdit", { name: adminEditingName })
    : AT("formAdd", "Add New Product");
}

function adminRerender() {
  if (!adminAuthorizedNow()) return;

  renderAdminProductsList();
  updateAdminPendingBadge();

  const reviewsTab = $("admin-tab-reviews-content");

  if (reviewsTab?.style.display === "block") {
    renderAdminReviewsList();
  }

  refreshFormTitle();
  renderProductImages();

  setAdminNav(
    Boolean(
      document.querySelector(".admin-dashboard-modal")
        ?.classList.contains("nav-open")
    )
  );

  $("admin-new-product-btn")?.setAttribute(
    "aria-label",
    AT("addNew", "Add new product")
  );

  $("admin-close-dashboard-btn")?.setAttribute(
    "aria-label",
    getTranslation("adminLogout", "Exit admin")
  );

  document.querySelectorAll(".admin-lang").forEach(group => {
    group.setAttribute(
      "aria-label",
      AT("langLabel", "Language")
    );
  });
}

// Mobile Navigation
function setAdminNav(open) {
  const modal = document.querySelector(
    ".admin-dashboard-modal"
  );

  const button = $("admin-menu-btn");
  if (!modal) return;

  modal.classList.toggle("nav-open", open);

  if (button) {
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute(
      "aria-label",
      open
        ? AT("menuClose", "Close menu")
        : AT("menuOpen", "Open menu")
    );
  }
}

// Dashboard
async function openAdminDashboard() {
  if (!adminAuthorizedNow()) {
    showAdminLoginPrompt();
    return;
  }

  const dashboard = $("admin-dashboard-backdrop");
  if (!dashboard) return;

  // Prevent duplicate dashboard initialization.
  if (dashboard.classList.contains("open")) {
    return;
  }

  dashboard.classList.add("open");

  updateAdminPendingBadge();
  renderAdminProductsList();
  switchAdminTab("list");

  try {
    await Promise.all([startAdminProductsListener(), startAdminReviewsListener()]);
  } catch (error) {
    console.error("Firestore connection failed:", error);
    showToast(AT("connectionFailed"));
  }
}

function closeAdminDashboard() {
  stopAdminReviewsSync();
  if (stopAdminProductsListener) {
    stopAdminProductsListener();
    stopAdminProductsListener = null;
  }

  adminProductsLoaded = false;

  $("admin-dashboard-backdrop")?.classList.remove("open");

  setAdminNav(false);
}

function switchAdminTab(tab) {
  if (tab !== "form") {
    adminImageUploadVersion++;
  }
  if (!adminAuthorizedNow()) return;

  setAdminNav(false);

  const content = document.querySelector(
    ".dashboard-content-area"
  );

  if (content) content.scrollTop = 0;

  document.querySelectorAll(".dashboard-tab-btn").forEach(button => {
    const selected = tab === "form" ? "list" : tab;

    button.classList.toggle(
      "active",
      button.dataset.tab === selected
    );
  });

  const listTab = $("admin-tab-list-content");
  const formTab = $("admin-tab-form-content");
  const reviewsTab = $("admin-tab-reviews-content");

  if (listTab) {
    listTab.style.display = tab === "list" ? "block" : "none";
  }

  if (formTab) {
    formTab.style.display = tab === "form" ? "block" : "none";
  }

  if (reviewsTab) {
    reviewsTab.style.display =
      tab === "reviews" ? "block" : "none";
  }

  const aboutTab = $("admin-tab-about-content");

  if (aboutTab) {
    aboutTab.style.display =
      tab === "about" ? "block" : "none";
  }

  if (tab === "about") {
    openAdminAboutManager();
  }

  if (tab === "list") renderAdminProductsList();
  if (tab === "reviews") renderAdminReviewsList();
}

// Dashboard Statistics
function renderAdminStats() {
  if (!adminAuthorizedNow()) return;

  const container = $("admin-stats");
  if (!container) return;

  const total = productsInventory.length;

  const available = productsInventory.filter(
    isProductAvailable
  ).length;

  const pending = productReviews.filter(
    review => review.status === "pending"
  ).length;

  const cards = [
    {
      iconName: "package",
      value: total,
      label: AT("statTotal", "Total products"),
      tab: "list"
    },
    {
      iconName: "check",
      value: available,
      label: AT("statOpen", "Available"),
      stat: "available",
      tab: "list"
    },
    {
      iconName: "star",
      value: pending,
      label: pending === 1
        ? AT("statReview1", "Pending review")
        : AT("statReviewN", "Pending reviews"),
      tab: "reviews"
    }
  ];

  container.innerHTML = cards.map(card => `
    <button type="button" class="admin-stat-card" data-go="${card.tab}">
      <span class="admin-stat-icon">${icon(card.iconName, 20)}</span>
      <span class="admin-stat-text">
        <span class="admin-stat-value tabular"${card.stat ? ` data-stat="${card.stat}"` : ""}>${card.value}</span>
        <span class="admin-stat-label">${adminEscape(card.label)}</span>
      </span>
    </button>
  `).join("");
}

// Refresh the stat numbers without rebuilding the cards.
function updateAdminStatValues() {
  const el = document.querySelector(
    '#admin-stats [data-stat="available"]'
  );
  if (!el) return renderAdminStats();

  el.textContent = productsInventory.filter(isProductAvailable).length;
}

function updateAdminPendingBadge() {
  if (!adminAuthorizedNow()) return;

  const pending = productReviews.filter(
    review => review.status === "pending"
  ).length;

  const badge = $("admin-pending-review-badge");

  if (badge) {
    badge.textContent = pending;
    badge.style.display =
      pending > 0 ? "inline-flex" : "none";
  }

  const counts = {
    "count-all-reviews": productReviews.length,
    "count-pending-reviews": pending,
    "count-approved-reviews": productReviews.filter(
      r => r.status === "approved"
    ).length,
    "count-rejected-reviews": productReviews.filter(
      r => r.status === "rejected"
    ).length
  };

  Object.entries(counts).forEach(([id, count]) => {
    if ($(id)) $(id).textContent = count;
  });

  renderAdminStats();
}

// Customer Reviews
function renderAdminReviewsList() {
  if (!adminAuthorizedNow()) return;

  const container = $("admin-reviews-list-container");
  if (!container) return;

  updateAdminPendingBadge();

  let filtered = productReviews.slice();

  if (adminReviewsFilter !== "all") {
    filtered = filtered.filter(
      review => review.status === adminReviewsFilter
    );
  }

  filtered.sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") {
      return -1;
    }

    if (b.status === "pending" && a.status !== "pending") {
      return 1;
    }

    const timeA = a.createdAt?.toMillis?.() || 0;
    const timeB = b.createdAt?.toMillis?.() || 0;

    return timeB - timeA;
  });

  if (!filtered.length) {
    container.innerHTML = `
      <div class="no-reviews-box" style="padding:40px 20px;">
        <p>${adminEscape(AT("revNone", "No reviews found"))}</p>
      </div>
    `;
    return;
  }

  const approveText = getTranslation(
    "adminBtnApprove",
    "Approve"
  );

  const rejectText = getTranslation(
    "adminBtnReject",
    "Reject"
  );

  const deleteText = getTranslation(
    "adminBtnDelete",
    "Delete"
  );

  container.innerHTML = filtered.map(review => {
    const product = productsInventory.find(
      p => p.id === review.productId
    );

    const productName = product
      ? (
        product.name?.[currentLanguage] ||
        product.name?.en ||
        ""
      )
      : review.productId || "DG Product";

    const status = [
      "pending",
      "approved",
      "rejected"
    ].includes(review.status)
      ? review.status
      : "pending";

    const statusKey =
      "f" +
      status.charAt(0).toUpperCase() +
      status.slice(1);

    const statusLabel = AT(statusKey, status);

    const rating = Math.max(
      0,
      Math.min(5, Number(review.rating) || 0)
    );

    const stars = renderStarsHtml(rating);

    return `
      <div class="admin-review-item is-${status}">
        <div class="admin-review-header">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="admin-review-product-tag">
              ${icon("package", 14)} ${adminEscape(productName)}
            </span>
            <span class="admin-review-status-pill status-${status}">
              ${adminEscape(statusLabel)}
            </span>
          </div>
          <span class="tabular" style="font-size:0.8rem;color:var(--color-text-light);">
            ${adminEscape(localizeReviewDate(review))}
          </span>
        </div>
        <div class="admin-review-content-box">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;flex-wrap:wrap;">
            <strong style="color:var(--color-brand-deep);font-size:0.95rem;">
              ${adminEscape(review.reviewerName)}
            </strong>
            <small style="color:var(--color-text-light);">
              ${adminEscape(review.location ? `(${review.location})` : "")}
            </small>
            <span style="color:#f59e0b;font-size:0.9rem;">
              ${stars}
            </span>
          </div>
          <h5 class="admin-review-title">
            ${adminEscape(review.title)}
          </h5>
          <p class="admin-review-body">
            ${adminEscape(review.comment)}
          </p>
        </div>
        <div class="admin-review-actions-bar">
          <span>
            ${adminEscape(AT("revId", "Review ID"))}
            <code style="font-size:0.75rem;">
              ${adminEscape(review.id)}
            </code>
          </span>
          <div class="admin-review-btn-group">
            ${status !== "approved"
              ? `<button type="button" class="btn-mod-action approve" ${adminPendingReviewActions.has(review.id) ? "disabled" : ""} data-review-action="approve" data-review-id="${adminEscape(review.id)}">${icon("check", 14)} ${adminEscape(approveText)}</button>`
              : ""}
            ${status !== "rejected"
              ? `<button type="button" class="btn-mod-action reject" ${adminPendingReviewActions.has(review.id) ? "disabled" : ""} data-review-action="reject" data-review-id="${adminEscape(review.id)}">${icon("x", 14)} ${adminEscape(rejectText)}</button>`
              : ""}
            <button type="button" class="btn-mod-action delete" ${adminPendingReviewActions.has(review.id) ? "disabled" : ""} data-review-action="delete" data-review-id="${adminEscape(review.id)}">
              ${icon("trash-2", 14)} ${adminEscape(deleteText)}
            </button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

/* ===== FIRESTORE ADMIN REVIEW MANAGEMENT ===== */

let firestoreReviews = null;
let stopAdminReviewsListener = null;
let adminReviewsLoaded = false;
let adminReviewsGeneration = 0;

const adminPendingReviewActions = new Set();

async function startAdminReviewsListener() {
  if (!adminAuthorizedNow()) return;

  const generation = ++adminReviewsGeneration;

  if (stopAdminReviewsListener) {
    stopAdminReviewsListener();
    stopAdminReviewsListener = null;
  }

  adminReviewsLoaded = false;
  productReviews = [];

  try {
    firestoreReviews =
      await import("./firestore-reviews.js");

    if (
      !adminAuthorizedNow() ||
      generation !== adminReviewsGeneration
    ) {
      return;
    }

    stopAdminReviewsListener =
      firestoreReviews.listenToAllReviews(
        reviews => {
          if (
            !adminAuthorizedNow() ||
            generation !== adminReviewsGeneration
          ) {
            return;
          }

          productReviews = Array.isArray(reviews)
            ? reviews
            : [];

          adminReviewsLoaded = true;

          updateAdminPendingBadge();
          renderAdminReviewsList();

          console.log(
            "DG PRODUCTS: Admin reviews synchronized:",
            productReviews.length
          );
        },

        error => {
          if (
            generation !== adminReviewsGeneration
          ) {
            return;
          }

          adminReviewsLoaded = false;

          console.error(
            "Firestore review loading failed:",
            error
          );

          showToast(
            AT("loadReviewsFailed")
          );
        }
      );

  } catch (error) {
    if (
      generation !== adminReviewsGeneration
    ) {
      return;
    }

    adminReviewsLoaded = false;

    console.error(
      "Admin reviews initialization failed:",
      error
    );

    showToast(
      AT("loadReviewsFailed")
    );
  }
}

function stopAdminReviewsSync() {
  adminReviewsGeneration++;

  if (stopAdminReviewsListener) {
    stopAdminReviewsListener();
    stopAdminReviewsListener = null;
  }

  adminReviewsLoaded = false;
  productReviews = [];

  adminPendingReviewActions.clear();

  const container =
    $("admin-reviews-list-container");

  if (container) {
    container.innerHTML = "";
  }

  const badge =
    $("admin-pending-review-badge");

  if (badge) {
    badge.textContent = "0";
    badge.style.display = "none";
  }

  [
    "count-all-reviews",
    "count-pending-reviews",
    "count-approved-reviews",
    "count-rejected-reviews"
  ].forEach(id => {
    if ($(id)) $(id).textContent = "0";
  });
}

function setReviewActionBusy(id, busy) {
  document.querySelectorAll(
    "[data-review-action][data-review-id]"
  ).forEach(button => {
    if (button.dataset.reviewId === id) {
      button.disabled = busy;
      button.setAttribute(
        "aria-busy",
        String(busy)
      );
    }
  });
}

async function performAdminReviewAction(id, action) {
  if (!adminAuthorizedNow()) {
    showToast(AT("authRequired"));
    return;
  }

  if (!adminReviewsLoaded || !firestoreReviews) {
    showToast(AT("reviewsLoading"));
    return;
  }

  if (
    !["approve", "reject", "delete"].includes(action)
  ) {
    return;
  }

  if (adminPendingReviewActions.has(id)) {
    return;
  }

  const review = productReviews.find(
    item => item.id === id
  );

  if (!review) {
    showToast(AT("reviewNotFound"));
    return;
  }

  if (action === "delete") {
    if (!confirm(
      AT("confirmDelReview", "Delete this review?")
    )) {
      return;
    }
  }

  const generation = adminReviewsGeneration;

  adminPendingReviewActions.add(id);
  setReviewActionBusy(id, true);

  try {
    if (action === "approve") {
      await firestoreReviews.updateReviewStatus(
        id,
        "approved"
      );
    }

    if (action === "reject") {
      await firestoreReviews.updateReviewStatus(
        id,
        "rejected"
      );
    }

    if (action === "delete") {
      await firestoreReviews.deleteFirestoreReview(id);
    }

    if (
      !adminAuthorizedNow() ||
      generation !== adminReviewsGeneration
    ) {
      return;
    }

    if (action === "approve") {
      showToast(
        getTranslation(
          "adminReviewApprovedToast",
          "Review approved and published!"
        )
      );
    }

    if (action === "reject") {
      showToast(
        getTranslation(
          "adminReviewRejectedToast",
          "Review rejected."
        )
      );
    }

    if (action === "delete") {
      showToast(
        getTranslation(
          "adminReviewDeletedToast",
          "Review permanently deleted."
        )
      );
    }

    console.log(
      "DG PRODUCTS: Review action completed:",
      action,
      id
    );

  } catch (error) {
    console.error(
      "Firestore review action failed:",
      error
    );

    if (
      adminAuthorizedNow() &&
      generation === adminReviewsGeneration
    ) {
      showToast(
        AT("reviewUpdateFailed")
      );
    }

  } finally {
    if (generation === adminReviewsGeneration) {
      adminPendingReviewActions.delete(id);
      setReviewActionBusy(id, false);
    }
  }
}

window.approveReview = function(id) {
  return performAdminReviewAction(id, "approve");
};

window.rejectReview = function(id) {
  return performAdminReviewAction(id, "reject");
};

window.deleteReview = function(id) {
  return performAdminReviewAction(id, "delete");
};

// Products List
function renderAdminProductsList() {
  if (!adminAuthorizedNow()) return;

  const tbody = $("admin-products-table-body");
  if (!tbody) return;

  renderAdminStats();

  const labels = Array.from(
    document.querySelectorAll(".admin-table thead th")
  ).map(th => th.textContent.trim());

  const label = index => adminEscape(labels[index] || "");

  const query = (
    $("admin-search")?.value || ""
  ).trim().toLowerCase();

  const list = productsInventory.filter(product => {
    if (!query) return true;

    return [
      product.name?.en,
      product.name?.si,
      product.name?.ta,
      product.category,
      getCategoryName(product.category),
      product.weight
    ].join(" ").toLowerCase().includes(query);
  });

  const count = $("admin-result-count");

  if (count) {
    count.textContent = query
      ? atf("countSome", {
          n: list.length,
          total: productsInventory.length
        })
      : atf("countAll", {
          n: productsInventory.length
        });
  }

  const empty = $("admin-empty");
  if (empty) empty.hidden = list.length > 0;

  tbody.innerHTML = list.map(product => {
    const available = isProductAvailable(product);
    const id = adminEscape(product.id);
    const image = adminEscape(
      cld(product.image, 120, true)
    );

    return `
      <tr>
        <td data-label="${label(0)}">
          <img src="${image}" class="admin-product-thumb" alt="${adminEscape(localizedField(product.name))}" onerror="imgFallback(this)">
        </td>
        <td data-label="${label(1)}">
          <strong>${adminEscape(localizedField(product.name))}</strong>
          ${currentLanguage !== "en" && product.name?.en && product.name.en !== localizedField(product.name) ? `<br><small style="color:#718096;">${adminEscape(product.name.en)}</small>` : ""}
          <label class="admin-switch">
            <input type="checkbox" data-toggle-id="${id}" ${available ? "checked" : ""} aria-label="${adminEscape(AT("switchAria", "Availability"))}">
            <span class="admin-switch-track"></span>
            <span class="admin-switch-text">
              ${adminEscape(
                available
                  ? AT("available", "Available")
                  : AT("notAvailable", "Unavailable")
              )}
            </span>
          </label>
        </td>
        <td data-label="${label(2)}">
          <span style="text-transform:capitalize;">
            ${adminEscape(getCategoryName(product.category))}
          </span>
        </td>
        <td class="tabular" data-label="${label(3)}">
          ${adminEscape(product.weight)}
        </td>
        <td class="tabular font-semibold" data-label="${label(4)}">
          ${adminEscape(adminMoney(product.priceLkr))}
        </td>
        <td data-label="${label(5)}">
          <div class="admin-actions-cell">
            <button type="button" class="btn-icon-action edit" data-product-action="edit" data-product-id="${id}">
              ${icon("square-pen", 14)} ${adminEscape(AT("editBtn", "Edit"))}
            </button>
            <button type="button" class="btn-icon-action delete" data-product-action="delete" data-product-id="${id}">
              ${icon("trash-2", 14)} ${adminEscape(getTranslation("adminBtnDelete", "Delete"))}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// Edit Product
window.editProductInAdmin = function(id) {
  if (!adminAuthorizedNow()) return;

  const product = productsInventory.find(
    p => p.id === id
  );

  if (!product) return;

  const values = {
    "form-prod-id": product.id,
    "form-prod-name-en": product.name?.en,
    "form-prod-name-si": product.name?.si,
    "form-prod-name-ta": product.name?.ta,
    "form-prod-price": product.priceLkr ?? "",
    "form-prod-weight": product.weight || "",
    "form-prod-category": product.category || "traditional",
    "form-prod-image": product.image,
    "form-prod-desc-en": product.description?.en,
    "form-prod-desc-si": product.description?.si,
    "form-prod-desc-ta": product.description?.ta,
    "form-prod-addinfo-en": product.additionalInfo?.en,
    "form-prod-addinfo-si": product.additionalInfo?.si,
    "form-prod-addinfo-ta": product.additionalInfo?.ta,
    "form-prod-tag-si": product.tagTranslations?.si,
    "form-prod-tag-ta": product.tagTranslations?.ta,
    "form-prod-tag": product.tag
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).value = value ?? "";
  });

  const palette = $("form-prod-palette");

  if (palette) {
    palette.value =
      Array.isArray(product.colors) &&
      product.colors.length === 4
        ? "custom"
        : product.palette || "lime";
  }

  paletteFor(product).forEach((color, index) => {
    const input = $("form-prod-c" + (index + 1));
    if (input) input.value = color;
  });

  $("form-prod-available").checked =
    isProductAvailable(product);

  $("form-prod-main").checked = Boolean(product.main);

  loadProductImages(product);
  adminEditingName = product.name?.en || "";

  refreshFormTitle();
  switchAdminTab("form");
};

// Delete Product
window.deleteProductInAdmin = async function(id) {
  if (!adminAuthorizedNow() || !adminProductsLoaded) {
    return;
  }

  const product = productsInventory.find(
    p => p.id === id
  );

  if (!product) return;

  const name = localizedField(product.name) || AT("thisProduct");

  if (!confirm(atf("confirmDelete", {name}))) {
    return;
  }

  try {
    await firestoreProducts.deleteFirestoreProduct(id);

    showToast(AT("toastDeleted"));
  } catch (error) {
    console.error("Firestore delete failed:", error);

    showToast(
      AT("deleteFailed")
    );
  }
};

// Product Form
function resetAdminProductForm() {
  resetProductImageUpload();
  $("admin-product-edit-form")?.reset();

  if ($("form-prod-id")) {
    $("form-prod-id").value = "";
  }

  adminEditingName = "";
  refreshFormTitle();
}

async function handleSaveProductForm(event) {
  event.preventDefault();

  if (adminProductSaving) return;
  if (adminImageUploading) {
    event.preventDefault();
    showToast(AT("waitUpload"));
    return;
  }
  event.preventDefault();

  if (!adminAuthorizedNow()) {
    showToast(AT("authRequired"));
    return;
  }

  const id =
    $("form-prod-id").value.trim() ||
    `dg-${Date.now()}`;

  const nameEn = $("form-prod-name-en").value.trim();

  const nameSi =
    $("form-prod-name-si").value.trim();

  const nameTa =
    $("form-prod-name-ta").value.trim();

  const priceLkr = Number(
    $("form-prod-price").value
  );

  const weight = $("form-prod-weight").value.trim();
  const category = $("form-prod-category").value;

  if (
    !nameEn ||
    !weight ||
    !Number.isFinite(priceLkr) ||
    priceLkr <= 0
  ) {
    showToast(
      AT("invalidProduct")
    );
    return;
  }

  const existingIndex = productsInventory.findIndex(
    p => p.id === id
  );

  const previous =
    existingIndex >= 0
      ? productsInventory[existingIndex]
      : null;

  const image =
    $("form-prod-image").value.trim() ||
    "images/logo.png";

  const descEn = $("form-prod-desc-en").value.trim();

  const descSi =
    $("form-prod-desc-si").value.trim();

  const descTa =
    $("form-prod-desc-ta").value.trim();

  const addInfoEn = $("form-prod-addinfo-en").value.trim();

  const gallery = [...new Set([
    image,
    ...adminProductImages.slice(1)
  ].filter(Boolean))];

  const productData = {
    ...(previous || {}),
    id,
    name: {
      en: nameEn,
      si: nameSi,
      ta: nameTa
    },
    category,
    priceLkr,
    weight,
    image,
    gallery,
    description: {
      en: descEn,
      si: descSi,
      ta: descTa
    },
    additionalInfo: {
      en: addInfoEn,
      si: $("form-prod-addinfo-si").value.trim(),
      ta: $("form-prod-addinfo-ta").value.trim()
    },
    tag: $("form-prod-tag").value.trim(),
    tagTranslations: {si: $("form-prod-tag-si").value.trim(), ta: $("form-prod-tag-ta").value.trim()},
    palette: $("form-prod-palette").value,
    colors: [1, 2, 3, 4].map(
      index => $("form-prod-c" + index).value
    ),
    available: $("form-prod-available").checked,
    main: $("form-prod-main").checked
  };

  if (!adminProductsLoaded || !firestoreProducts) {
    showToast(AT("productsLoading"));
    return;
  }

  adminProductSaving = true;
  syncProductImageControls();
  renderProductImages();

  try {
    await firestoreProducts.saveFirestoreProduct(
      productData
    );

    showToast(
      existingIndex >= 0
        ? AT("toastUpdated", "Product updated.")
        : AT("toastAdded", "Product added.")
    );

    resetAdminProductForm();
    switchAdminTab("list");
  } catch (error) {
    console.error("Firestore product save failed:", error);

    showToast(
      AT("saveFailed")
    );
  } finally {
    adminProductSaving = false;
    syncProductImageControls();
    renderProductImages();
  }
}


// Review Filters
function initializeReviewFilters() {
  const select = $("admin-review-filter-select");

  function syncReviewFilterSelect() {
    if (!select) return;

    const buttons = Array.from(
      document.querySelectorAll(".review-filter-btn")
    );

    select.innerHTML = buttons.map(button => {
      const filter = button.dataset.filter || "all";

      const text = button.textContent
        .replace(/\s+/g, " ")
        .trim();

      return `
        <option value="${adminEscape(filter)}" ${filter === adminReviewsFilter ? "selected" : ""}>
          ${adminEscape(text)}
        </option>
      `;
    }).join("");
  }

  function setReviewFilter(filter) {
    adminReviewsFilter = filter || "all";

    document.querySelectorAll(
      ".review-filter-btn"
    ).forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.filter === adminReviewsFilter
      );
    });

    syncReviewFilterSelect();
    renderAdminReviewsList();
  }

  document.querySelectorAll(
    ".review-filter-btn"
  ).forEach(button => {
    button.addEventListener(
      "click",
      () => setReviewFilter(button.dataset.filter)
    );
  });

  select?.addEventListener(
    "change",
    () => setReviewFilter(select.value)
  );

  const filterBox = document.querySelector(
    ".admin-review-filters"
  );

  if (filterBox && select) {
    syncReviewFilterSelect();

    new MutationObserver(() => {
      const labels = Array.from(
        filterBox.querySelectorAll(".review-filter-btn")
      ).map(button =>
        button.textContent.replace(/\s+/g, " ").trim()
      );

      const current = Array.from(
        select.options
      ).map(option => option.textContent.trim());

      if (labels.join("|") !== current.join("|")) {
        syncReviewFilterSelect();
      }
    }).observe(filterBox, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
}

// Product Colour Palettes
function initializeProductPalettes() {
  const select = $("form-prod-palette");
  if (!select) return;

  select.addEventListener("change", () => {
    const palette = PRODUCT_PALETTES[select.value];
    if (!palette) return;

    palette.colors.forEach((color, index) => {
      const input = $("form-prod-c" + (index + 1));

      if (input) input.value = color;
    });

    const tag = $("form-prod-tag");

    if (tag && !tag.value) {
      tag.value = palette.tag || "";
    }
  });

  [1, 2, 3, 4].forEach(index => {
    $("form-prod-c" + index)?.addEventListener(
      "input",
      () => {
        select.value = "custom";
      }
    );
  });
}

// Product Table Events
function initializeProductTableEvents() {
  $("admin-search")?.addEventListener(
    "input",
    renderAdminProductsList
  );

  $("admin-products-table-body")?.addEventListener(
    "click",
    event => {
      if (!adminAuthorizedNow()) return;

      const button = event.target.closest(
        "[data-product-action]"
      );

      if (!button) return;

      const id = button.dataset.productId;

      if (button.dataset.productAction === "edit") {
        editProductInAdmin(id);
      }

      if (button.dataset.productAction === "delete") {
        deleteProductInAdmin(id);
      }
    }
  );

  $("admin-products-table-body")?.addEventListener(
    "change",
    async event => {
      const input = event.target.closest(
        "[data-toggle-id]"
      );

      if (!input) return;

      const id = input.dataset.toggleId;
      const available = input.checked;

      if (
        !adminAuthorizedNow() ||
        !adminProductsLoaded ||
        !firestoreProducts
      ) {
        input.checked = !available;
        showToast(AT("productsLoading"));
        return;
      }

      const product = productsInventory.find(p => p.id === id);
      if (!product) return;

      // Optimistic UI: update only this switch. No re-render,
      // no disabled/enabled flip (that drops focus and can scroll).
      adminPendingToggles.add(id);
      syncAvailabilitySwitch(input, available);

      try {
        await firestoreProducts.setProductAvailability(id, available);

        showToast(
          available
            ? AT("toastOn", "Product available.")
            : AT("toastOff", "Product unavailable.")
        );
      } catch (error) {
        console.error(
          "Firestore availability update failed:",
          error
        );

        syncAvailabilitySwitch(input, !available);
        showToast(
          AT("availabilityFailed")
        );
      } finally {
        adminPendingToggles.delete(id);
        updateAdminStatValues();
      }
    }
  );
}

// Review Action Events
function initializeReviewActions() {
  $("admin-reviews-list-container")?.addEventListener(
    "click",
    event => {
      if (!adminAuthorizedNow()) return;

      const button = event.target.closest(
        "[data-review-action]"
      );

      if (!button) return;

      const id = button.dataset.reviewId;
      const action = button.dataset.reviewAction;

      if (action === "approve") approveReview(id);
      if (action === "reject") rejectReview(id);
      if (action === "delete") deleteReview(id);
    }
  );
}

// Dashboard Events
function initializeAdminDashboardEvents() {
  document.querySelectorAll(
    ".dashboard-tab-btn"
  ).forEach(button => {
    button.addEventListener("click", () => {
      if (!adminAuthorizedNow()) return;

      const tab = button.dataset.tab;

      if (tab === "form") {
        resetAdminProductForm();
      }

      switchAdminTab(tab);
    });
  });

  $("admin-new-product-btn")?.addEventListener(
    "click",
    () => {
      if (!adminAuthorizedNow()) return;

      resetAdminProductForm();
      switchAdminTab("form");
    }
  );

  $("admin-cancel-form-btn")?.addEventListener(
    "click",
    () => {
      resetAdminProductForm();
      switchAdminTab("list");
    }
  );

  $("admin-back-btn")?.addEventListener(
    "click",
    () => {
      resetAdminProductForm();
      switchAdminTab("list");
    }
  );

  // Disable local-only reset until Firestore reset is implemented.
  const resetButton = $("admin-reset-catalog-btn");

  if (resetButton) {
    resetButton.disabled = true;
  }

  $("admin-product-edit-form")?.addEventListener(
    "submit",
    handleSaveProductForm
  );

  $("admin-stats")?.addEventListener(
    "click",
    event => {
      const button = event.target.closest("[data-go]");

      if (button) {
        switchAdminTab(button.dataset.go);
      }
    }
  );

  $("admin-menu-btn")?.addEventListener(
    "click",
    () => {
      const open = !document.querySelector(
        ".admin-dashboard-modal"
      )?.classList.contains("nav-open");

      setAdminNav(open);
    }
  );

  $("admin-nav-backdrop")?.addEventListener(
    "click",
    () => setAdminNav(false)
  );

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      setAdminNav(false);
    }
  });

  window.matchMedia(
    "(min-width: 769px)"
  ).addEventListener?.("change", event => {
    if (event.matches) {
      setAdminNav(false);
    }
  });
}

// Firebase Login Events
function initializeAdminLoginEvents() {
  $("admin-login-cancel-btn")?.addEventListener(
    "click",
    () => DG.go("index.html")
  );

  $("admin-login-submit-btn")?.addEventListener(
    "click",
    loginAdminWithFirebase
  );

  [
    "admin-email-input",
    "admin-password-input"
  ].forEach(id => {
    $(id)?.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        loginAdminWithFirebase();
      }
    });
  });

  $("admin-close-dashboard-btn")?.addEventListener(
    "click",
    logoutAdminFromFirebase
  );
}

// Initialize Admin Page
DG.ready(() => {
  showAdminLoginPrompt();

  initializeAdminLoginEvents();
  initializeAdminFirebase();
  initializeAdminDashboardEvents();
  initializeProductTableEvents();
  initializeReviewActions();
  initializeReviewFilters();
  initializeProductPalettes();

  window.addEventListener(
    "dg:rerender",
    adminRerender
  );
});


/* ============================================================
   ADMIN PRODUCT IMAGE UPLOAD
   ============================================================ */



/* ===== UNIFIED PRODUCT IMAGE FUNCTIONALITY ===== */

const MAX_PRODUCT_IMAGES = 6;

let adminImageUploading = false;
let adminProductSaving = false;
let adminImageUploadVersion = 0;
let adminProductImages = [];

function cleanProductImages(images) {
  return [...new Set(
    images
      .filter(url => typeof url === "string")
      .map(url => url.trim())
      .filter(Boolean)
  )];
}

function renderProductImages() {
  const list = $("form-prod-images-list");
  const count = $("form-prod-images-count");

  if (!list || !count) return;

  list.replaceChildren();

  adminProductImages.forEach((url, index) => {
    const card = document.createElement("div");

    card.className =
      "admin-unified-image-card" +
      (index === 0 ? " is-main" : "");

    const img = document.createElement("img");
    img.alt = tf("productPhoto", {n:index+1});
    img.loading = "lazy";
    img.onerror = () => imgFallback(img);
    img.src = cld(url, 350);

    const label = document.createElement("div");
    label.className = "admin-unified-image-label";

    label.textContent =
      index === 0 ? AT("mainImage") : tf("photoNumber", {n:index+1});

    const actions = document.createElement("div");
    actions.className = "admin-unified-image-actions";

    const controls = [
      [
        "main",
        index === 0 ? AT("mainImage") : AT("setMain"),
        index === 0 ? AT("mainImage") : AT("setMain"),
        index === 0
      ],
      ["remove", AT("remove"), AT("remove"), false]
    ];

    controls.forEach(([action, text, title, disabled]) => {
      const button = document.createElement("button");

      button.type = "button";
      button.dataset.action = action;
      button.textContent = text;
      button.title = title;
      button.setAttribute("aria-label", title);
      button.disabled = disabled || adminImageUploading || adminProductSaving;

      button.addEventListener("click", () => {
        changeProductImageOrder(action, index);
      });

      actions.appendChild(button);
    });

    card.append(img, label, actions);
    list.appendChild(card);
  });

  count.textContent =
    atf("imageCount", {n:adminProductImages.length, max:MAX_PRODUCT_IMAGES});
}

function syncMainProductImage() {
  const input = $("form-prod-image");

  if (input) {
    input.value = adminProductImages[0] || "";
  }

  renderProductImages();
}

function changeProductImageOrder(action, index) {
  if (!adminAuthorizedNow() || adminImageUploading || adminProductSaving) return;

  if (index < 0 || index >= adminProductImages.length) return;

  if (action === "remove") {
    adminProductImages.splice(index, 1);

  } else if (action === "main" && index > 0) {
    const selected = adminProductImages.splice(index, 1)[0];
    adminProductImages.unshift(selected);
  }

  syncMainProductImage();
}
function updateProductImagePreview() {
  if (adminImageUploading || adminProductSaving) return;
  const input = $("form-prod-image");

  if (!input) return;

  const url = input.value.trim();

  adminProductImages = cleanProductImages([
    url,
    ...adminProductImages.slice(1)
  ]);

  syncMainProductImage();
}

function resetProductImageUpload() {
  adminImageUploadVersion++;
  adminProductImages = [];

  const fileInput = $("form-prod-image-file");
  const progress = $("form-prod-upload-progress");
  const wrap = $("form-prod-upload-progress-wrap");
  const status = $("form-prod-upload-status");

  if (fileInput) fileInput.value = "";
  if (progress) progress.value = 0;
  if (wrap) wrap.hidden = true;
  setLocalizedMessage(status, "");

  renderProductImages();
}

function loadProductImages(product) {
  resetProductImageUpload();

  adminProductImages = cleanProductImages([
    product.image,
    ...(Array.isArray(product.gallery)
      ? product.gallery
      : [])
  ]);

  syncMainProductImage();
}

async function handleProductImageUpload() {
  if (!adminAuthorizedNow()) {
    showToast(AT("authRequired"));
    return;
  }

  if (adminImageUploading || adminProductSaving) return;

  const fileInput = $("form-prod-image-file");
  const urlInput = $("form-prod-image");
  const button = $("form-prod-upload-btn");
  const progress = $("form-prod-upload-progress");
  const wrap = $("form-prod-upload-progress-wrap");
  const status = $("form-prod-upload-status");

  const files = Array.from(fileInput.files || []);

  if (!files.length) {
    status.style.color = "#b91c1c";
    setLocalizedMessage(status, "a_selectImages");
    return;
  }

  if (files.length > MAX_PRODUCT_IMAGES) {
    status.style.color = "#b91c1c";
    setLocalizedMessage(status, "a_maxImages");
    return;
  }

  const version = ++adminImageUploadVersion;

  const uploadedImages = [];

  adminImageUploading = true;
  syncProductImageControls();

  progress.value = 0;
  wrap.hidden = false;

  status.style.color = "#0a4023";
  setLocalizedMessage(status, "a_preparingImages");

  renderProductImages();

  try {
    const { uploadImage, validateImage } =
      await import("./cloudinary-upload.js");

    // Validate all files before uploading any.
    files.forEach(file => validateImage(file));

    // Sequential upload preserves file order.
    for (let i = 0; i < files.length; i++) {
      if (
        version !== adminImageUploadVersion ||
        !adminAuthorizedNow()
      ) return;

      const result = await uploadImage(
        files[i],
        percent => {
          if (version !== adminImageUploadVersion) return;

          progress.value =
            ((i + percent / 100) / files.length) * 100;

          setLocalizedMessage(status, "a_uploadPct", {n:i+1,total:files.length,pct:percent});
        }
      );

      if (
        version !== adminImageUploadVersion ||
        !adminAuthorizedNow()
      ) return;

      uploadedImages.push(result.url);
    }

    // Replace the image set only after all uploads succeed.
    adminProductImages = cleanProductImages(uploadedImages);

    syncMainProductImage();

    progress.value = 100;

    status.style.color = "#15803d";

    setLocalizedMessage(status, "a_imagesUploaded", {n:uploadedImages.length});

    fileInput.value = "";

    showToast(AT("uploadToast"));

  } catch (error) {
    if (version === adminImageUploadVersion) {
      wrap.hidden = true;
      status.style.color = "#b91c1c";

      setLocalizedMessage(status, localizedUploadError(error));
    }

    console.error("Product image upload failed:", error);

  } finally {
    adminImageUploading = false;
    syncProductImageControls();

    renderProductImages();
  }
}

function initProductImageUpload() {
  const button = $("form-prod-upload-btn");
  const urlInput = $("form-prod-image");
  const fileInput = $("form-prod-image-file");

  if (!button || !urlInput || !fileInput) return;

  button.addEventListener(
    "click",
    handleProductImageUpload
  );

  urlInput.addEventListener(
    "change",
    updateProductImagePreview
  );

  fileInput.addEventListener("change", () => {
    const status = $("form-prod-upload-status");
    const files = Array.from(fileInput.files || []);

    status.style.color = "#0a4023";

    setLocalizedMessage(status, files.length ? "a_imagesSelected" : "", {n:files.length,name:files[0]?.name});
  });

  renderProductImages();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initProductImageUpload,
    { once: true }
  );
} else {
  initProductImageUpload();
}


/* ===== PRODUCT IMAGE OPERATION LOCK ===== */

function syncProductImageControls() {
  const busy = adminImageUploading || adminProductSaving;

  [
    "form-prod-image-file",
    "form-prod-upload-btn",
    "form-prod-image"
  ].forEach(id => {
    const element = $(id);
    if (element) element.disabled = busy;
  });

  const submitButton = $("admin-product-edit-form")
    ?.querySelector('[type="submit"]');

  if (submitButton) {
    submitButton.disabled = busy;
  }

  [
    "admin-back-btn",
    "admin-cancel-form-btn"
  ].forEach(id => {
    const element = $(id);
    if (element) element.disabled = busy;
  });
}


/* ===== DYNAMIC ABOUT US MANAGEMENT ===== */

let adminAboutModule = null;

async function openAdminAboutManager() {
    if (!adminAuthorizedNow()) return;

    const uid = firebaseAuth.currentUser.uid;

    try {
        adminAboutModule =
            adminAboutModule ||
            await import("./admin-about.js");

        if (!adminAuthorizedNow() ||
            firebaseAuth.currentUser.uid !== uid) {
            return;
        }

        await adminAboutModule.openAboutManager(
            adminAuthorizedNow
        );

    } catch (error) {
        console.error("About Us manager error:", error);

        const status = $("about-upload-status");

        if (status) {
            setLocalizedMessage(status, "a_aboutInitFailed");
        }
    }
}

function resetAdminAboutSession() {
    if (adminAboutModule) {
        adminAboutModule.resetAboutManager();
    }
}

// Admin password visibility toggle
(function () {
  function initPasswordToggle() {
    const input = document.getElementById("admin-password-input");
    const button = document.getElementById("admin-password-toggle");

    if (!input || !button) return;

    const labels = {
      en: ["Show password", "Hide password"],
      si: ["මුරපදය පෙන්වන්න", "මුරපදය සඟවන්න"],
      ta: ["கடவுச்சொல்லைக் காட்டு", "கடவுச்சொல்லை மறை"]
    };

    function refresh() {
      const visible = input.type === "text";
      const lang = document.documentElement.lang.split("-")[0];
      const label = (labels[lang] || labels.en)[visible ? 1 : 0];

      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(visible));
      button.title = label;

      button.querySelector(".password-eye").hidden = visible;
      button.querySelector(".password-eye-off").hidden = !visible;
    }

    function hidePassword() {
      input.type = "password";
      refresh();
    }

    button.addEventListener("click", () => {
      input.type = input.type === "password" ? "text" : "password";
      refresh();
    });

    document.getElementById("admin-login-submit-btn")
      ?.addEventListener("click", hidePassword, true);

    document.getElementById("admin-login-cancel-btn")
      ?.addEventListener("click", hidePassword, true);

    input.addEventListener("keydown", event => {
      if (event.key === "Enter") hidePassword();
    }, true);

    new MutationObserver(refresh).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"]
    });

    const modal = input.closest(".modal-backdrop");

    if (modal) {
      new MutationObserver(() => {
        if (!modal.classList.contains("open")) hidePassword();
      }).observe(modal, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }

    hidePassword();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPasswordToggle);
  } else {
    initPasswordToggle();
  }
})();
