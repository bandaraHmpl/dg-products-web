/* DG PRODUCTS - Firestore Review Management */

import { db } from "./firebase-config.js";

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const reviewsCollection = collection(db, "reviews");

// Convert Firestore data to existing website format
function mapReview(item) {
  const data = item.data();

  return {
    ...data,
    id: item.id,
    reviewerName: data.name || "",
    date: data.createdAt?.toDate()
      .toLocaleDateString("en-US") || ""
  };
}

// Submit a customer review
export async function submitReview(review) {
  return await addDoc(reviewsCollection, {
    productId: review.productId,
    name: review.reviewerName.trim(),
    location: (review.location || "").trim(),
    title: (review.title || "").trim(),
    rating: Number(review.rating),
    comment: review.comment.trim(),
    status: "pending",
    createdAt: serverTimestamp()
  });
}

// Listen to approved public reviews
export function listenToApprovedReviews(
  onUpdate,
  onError
) {
  const approvedQuery = query(
    reviewsCollection,
    where("status", "==", "approved")
  );

  return onSnapshot(
    approvedQuery,
    snapshot => {
      onUpdate(snapshot.docs.map(mapReview));
    },
    onError
  );
}

// Admin: listen to all reviews
export function listenToAllReviews(
  onUpdate,
  onError
) {
  return onSnapshot(
    reviewsCollection,
    snapshot => {
      onUpdate(snapshot.docs.map(mapReview));
    },
    onError
  );
}

// Admin: approve or reject review
export async function updateReviewStatus(
  reviewId,
  status
) {
  if (!["approved", "rejected"].includes(status)) {
    throw new Error("Invalid review status.");
  }

  await updateDoc(
    doc(db, "reviews", reviewId),
    { status }
  );
}

// Admin: permanently delete review
export async function deleteFirestoreReview(
  reviewId
) {
  await deleteDoc(
    doc(db, "reviews", reviewId)
  );
}