
/* DG PRODUCTS - Firestore Product Management */
import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const productsCollection = collection(db, "products");

// Get all products from Firestore
export async function getFirestoreProducts() {
  const snapshot = await getDocs(productsCollection);
  return snapshot.docs.map(item => ({
    ...item.data(),
    id: item.id
  }));
}

// Listen for real-time product changes
export function listenToProducts(onUpdate, onError) {
  return onSnapshot(productsCollection, snapshot => {
    const products = snapshot.docs.map(item => ({
      ...item.data(),
      id: item.id
    }));
    onUpdate(products);
  }, error => {
    console.error("Products listener failed:", error);
    if (onError) onError(error);
  });
}

// Add or update a product
export async function saveFirestoreProduct(product) {
  if (!product?.id) throw new Error("Product ID is required.");
  await setDoc(doc(db, "products", product.id), product);
}

// Change only the availability field (never overwrites the rest of the product)
export async function setProductAvailability(productId, available) {
  if (!productId) throw new Error("Product ID is required.");
  await updateDoc(doc(db, "products", productId), { available: Boolean(available) });
}

// Delete a product permanently
export async function deleteFirestoreProduct(productId) {
  if (!productId) throw new Error("Product ID is required.");
  await deleteDoc(doc(db, "products", productId));
}

// One-time initial product upload
export async function uploadInitialProducts(products) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error("No products provided.");
  }

  const existing = await getDocs(productsCollection);
  if (!existing.empty) {
    throw new Error("Products already exist in Firestore. Upload cancelled.");
  }

  const batch = writeBatch(db);
  const ids = new Set();

  for (const product of products) {
    if (!product?.id || ids.has(product.id)) {
      throw new Error("Missing or duplicate product ID.");
    }
    ids.add(product.id);
    batch.set(doc(db, "products", product.id), product);
  }

  await batch.commit();
  return products.length;
}
