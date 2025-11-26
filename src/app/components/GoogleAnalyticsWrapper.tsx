"use client";
import { Suspense } from "react";
import GoogleAnalytics, { PageViewTracker } from "./GoogleAnalytics";
export default function GoogleAnalyticsWrapper() {
  if (process.env.NODE_ENV !== "production") {
    console.log(
      "Google Analytics running in development mode with debug enabled"
    );
  }
  return (
    <>
      <GoogleAnalytics />
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
    </>
  );
}