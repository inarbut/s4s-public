import { MetadataRoute } from "next";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
if (!getApps().length) {
  const serviceAccount = {
    type: "service_account",
    project_id: "s4s-kse",
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  };
  try {
    initializeApp({
      credential: cert(serviceAccount as any),
      projectId: "s4s-kse",
    });
  } catch (error) {
    console.log("Firebase admin initialization error:", error);
    initializeApp({
      projectId: "s4s-kse",
    });
  }
}
const db = getFirestore();
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://s4s-merch.com";
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/checkout`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
  try {
    const tshirtsSnapshot = await db.collection("tshirts").get();
    const tshirtRoutes: MetadataRoute.Sitemap = [];
    tshirtsSnapshot.forEach((doc) => {
      const data = doc.data();
      let lastModified = new Date();
      if (data.createdAt) {
        if (
          data.createdAt.toDate &&
          typeof data.createdAt.toDate === "function"
        ) {
          lastModified = data.createdAt.toDate();
        } else if (data.createdAt instanceof Date) {
          lastModified = data.createdAt;
        }
      }
      tshirtRoutes.push({
        url: `${baseUrl}/tshirt/${doc.id}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.9,
      });
    });
    const categories = ["EBD", "BE", "SEBA", "PS", "AI", "LAW", "AM", "CS"];
    const categoryRoutes: MetadataRoute.Sitemap = categories.map(
      (category) => ({
        url: `${baseUrl}/?category=${category}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.7,
      })
    );
    return [...staticRoutes, ...tshirtRoutes, ...categoryRoutes];
  } catch (error) {
    console.error("Error generating sitemap:", error);
    return staticRoutes;
  }
}